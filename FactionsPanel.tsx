import React from 'react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  canDefectToFaction,
  formatGalacticYear,
  getActiveFactionsForEra,
  getEraById,
  getFactionById,
  getReputationStanding,
} from '../engine/engine';
import { EraBackdropImage } from './DatapadEmblem';

interface FactionsPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onDefect: (targetFactionId: string) => void;
}

const FORCE_POLICY_LABEL: Record<string, string> = {
  encouraged: 'Force Users Welcomed',
  restricted: 'Force Strictly Regulated',
  hunted: 'Jedi Hunted · Dark Enforcers Only',
  neutral: 'Indifferent to the Force',
  dark_preferred: 'Dark Side Advantageous',
};

export const FactionsPanel: React.FC<FactionsPanelProps> = ({ state, catalog, onDefect }) => {
  const era = getEraById(catalog, state.eraId);
  const activeFactions = getActiveFactionsForEra(catalog, state.eraId);
  const currentFaction = activeFactions.find((f) => f.id === state.factionId);

  return (
    <div className="space-y-6">
      {/* Current Era Overview Banner */}
      {era && (
        <section className="rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden">
          <div className="relative h-36 sm:h-44 w-full">
            <EraBackdropImage
              src={era.bannerImage}
              alt={era.name}
              title={era.name}
              className="h-full w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111720] via-[#111720]/70 to-[#111720]/10" />
            <div className="absolute bottom-3 left-4 right-4 sm:left-5 sm:right-5">
              <div className="font-mono-tabular text-xs font-medium text-[#E0A43E]">
                {formatGalacticYear(state.currentYear)} · {formatGalacticYear(era.startYear)} – {formatGalacticYear(era.endYear)} · {era.currencyName}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white">
                {era.name}
              </h2>
            </div>
          </div>
          <div className="p-4 sm:p-5 space-y-3">
            <p className="text-sm text-[#B2C0D0] leading-relaxed">{era.summary}</p>
            {currentFaction && (
              <p className="text-xs text-[#94A3B8] border-t border-[#1E2937] pt-3">
                Current Allegiance Protocol ({currentFaction.shortName}): {currentFaction.defectionRules.loreNote}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Active Factions Standing & Defection */}
      <section className="space-y-3">
        <h3 className="font-display text-xl font-bold tracking-wide text-white">
          Active Galactic Factions
        </h3>
        <div className="divide-y divide-[#1E2937] rounded-2xl border border-[#253142] bg-[#111720] overflow-hidden">
          {activeFactions.map((fac) => {
            const rep = state.factionRep[fac.id] ?? 0;
            const standing = getReputationStanding(rep);
            const isAligned = state.factionId === fac.id;
            const defectCheck = canDefectToFaction(state, fac.id, catalog);
            const barPercent = Math.round(((rep + 100) / 200) * 100);

            return (
              <article key={fac.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <h4 className="text-base font-semibold text-white">{fac.name}</h4>
                      {isAligned && (
                        <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                          Active Allegiance
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tabular text-xs text-[#94A3B8]">
                      HQ: {fac.headquarters} · {FORCE_POLICY_LABEL[fac.forcePolicy] ?? fac.forcePolicy}
                    </div>
                  </div>

                  {!isAligned && (
                    <button
                      type="button"
                      disabled={!defectCheck.eligible}
                      onClick={() => onDefect(fac.id)}
                      aria-label={`Defect to ${fac.name}`}
                      className={`min-h-[44px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        defectCheck.eligible
                          ? 'border border-[#E0A43E] text-[#E0A43E] hover:bg-[#E0A43E] hover:text-[#0B0F14]'
                          : 'border border-[#253142] text-[#64748B] cursor-not-allowed'
                      }`}
                    >
                      Pledge / Defect
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#A5B4C6] leading-relaxed">{fac.description}</p>

                {/* Multi-Tier Rank Ladder & Rivals Metadata */}
                <div className="space-y-1 text-xs text-[#94A3B8]">
                  <div className="leading-relaxed">
                    <span className="font-medium text-[#CBD5E1]">
                      Rank Ladder ({fac.rank_ladder.length} Tiers):
                    </span>{' '}
                    {fac.rank_ladder.join(' → ')}
                  </div>
                  {fac.rivals.length > 0 && (
                    <div>
                      <span className="font-medium text-[#CBD5E1]">Rivals:</span>{' '}
                      {fac.rivals
                        .map((rid) => getFactionById(catalog, rid)?.shortName ?? rid)
                        .join(' · ')}
                    </div>
                  )}
                </div>

                {/* Reputation Meter */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-[#94A3B8]">Reputation Standing</span>
                    <span className="font-mono-tabular font-medium text-[#E6EDF5]">
                      {rep > 0 ? `+${rep}` : rep} · {standing}
                    </span>
                  </div>
                  <div className="relative h-2 w-full rounded-full bg-[#1C2634] overflow-hidden">
                    <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#475569]" aria-hidden="true" />
                    <div
                      className="h-full rounded-full transition-[width] duration-200"
                      style={{ width: `${barPercent}%`, backgroundColor: fac.accentColor }}
                    />
                  </div>
                </div>

                {!isAligned && !defectCheck.eligible && (
                  <p className="text-xs text-[#D68989]">{defectCheck.reasons[0]}</p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Galactic Historical Timeline */}
      {era && (
        <section className="rounded-2xl border border-[#253142] bg-[#111720] p-4 sm:p-5 space-y-3">
          <h3 className="font-display text-xl font-bold tracking-wide text-white">
            Era Historical Timeline
          </h3>
          <div className="divide-y divide-[#1E2937]">
            {era.galacticMilestones.map((ms) => {
              const reached = state.currentYear >= ms.year;
              return (
                <div key={`${era.id}_${ms.year}`} className="py-3 space-y-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span
                      className={`text-sm font-semibold ${
                        reached ? 'text-white' : 'text-[#64748B]'
                      }`}
                    >
                      {ms.title}
                    </span>
                    <span
                      className={`font-mono-tabular text-xs whitespace-nowrap ${
                        reached ? 'text-[#E0A43E]' : 'text-[#64748B]'
                      }`}
                    >
                      {formatGalacticYear(ms.year)} · {reached ? 'Occurred' : 'Upcoming'}
                    </span>
                  </div>
                  <p className={`text-xs leading-relaxed ${reached ? 'text-[#9FB0C3]' : 'text-[#546478]'}`}>
                    {reached ? ms.description : 'Galactic intelligence has not yet witnessed this turning point.'}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
