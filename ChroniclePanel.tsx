import React from 'react';
import type { CharacterState, ChronicleEntry, GameCatalog } from '../engine/types';
import { formatGalacticYear, getEraById } from '../engine/engine';
import { VitalsSidebar } from './VitalsSidebar';

interface ChroniclePanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onAgeUp: () => void;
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

export const ChroniclePanel: React.FC<ChroniclePanelProps> = ({ state, catalog, onAgeUp }) => {
  const era = getEraById(catalog, state.eraId);

  return (
    <div className="space-y-5">
      {/* Mobile-only Vitals Summary directly at top of Chronicle tab */}
      <div className="lg:hidden">
        <VitalsSidebar
          state={state}
          catalog={catalog}
          onAgeUp={onAgeUp}
          showDesktopAgeButton={false}
        />
      </div>

      {/* Chronicle Log Feed */}
      <section
        aria-label="Life chronicle log"
        className="rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 sm:px-5 py-4 border-b border-[#1E2937]">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Life Chronicle
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {era?.name ?? state.eraId} · {formatGalacticYear(state.currentYear)} · {state.chronicle.length} recorded entries
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-[#E0A43E] whitespace-nowrap">
            {state.actionsRemaining}/{state.maxActionsPerYear} actions this year
          </span>
        </div>

        <div className="divide-y divide-[#1E2937]">
          {state.chronicle.map((entry) => (
            <article key={entry.id} className="px-4 sm:px-5 py-3.5 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F1F5F9]">{entry.title}</h3>
                <span className="font-mono-tabular text-[11px] text-[#7B8BA0] whitespace-nowrap">
                  {formatGalacticYear(entry.year)} · Age {entry.age} ·{' '}
                  <span className={ENTRY_ACCENT[entry.type]}>{ENTRY_KIND_LABEL[entry.type]}</span>
                </span>
              </div>
              <p className="text-sm text-[#B2C0D0] leading-relaxed">{entry.body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};
