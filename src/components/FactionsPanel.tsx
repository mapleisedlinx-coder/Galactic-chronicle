import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Compass, GitBranch, Globe2, History, Shield } from 'lucide-react';
import type { CharacterState, GameCatalog } from '../engine/types';
import {
  canDefectToFaction,
  ensureGalacticTimelineState,
  formatGalacticYear,
  getActiveFactionsForEra,
  getEffectiveEraData,
  getEffectivePlanets,
  getFactionById,
  getLoreForEra,
  getLoreForFaction,
  getReputationStanding,
  getTierAuthorityProfile,
} from '../engine/engine';
import { CollapsibleSection } from './CollapsibleSection';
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

export const FactionsPanel: React.FC<FactionsPanelProps> = React.memo(({ state, catalog, onDefect }) => {
  const [openEraOverview, setOpenEraOverview] = useState(true);
  const [openFactions, setOpenFactions] = useState(true);
  const [openTimeline, setOpenTimeline] = useState(true);
  const [expandedFactionLore, setExpandedFactionLore] = useState<Record<string, boolean>>({});

  const era = getEffectiveEraData(state, catalog);
  const galacticState = ensureGalacticTimelineState(state, catalog);
  const tierAuthority = getTierAuthorityProfile(state, catalog);
  const activeFactions = getActiveFactionsForEra(catalog, state.eraId);
  const currentFaction = activeFactions.find((f) => f.id === state.factionId);
  const eraLore = era ? getLoreForEra(state.eraId, catalog) : [];
  const effectivePlanets = getEffectivePlanets(state, catalog);

  const allExpanded = openEraOverview && openFactions && openTimeline;
  const setAll = (next: boolean) => {
    setOpenEraOverview(next);
    setOpenFactions(next);
    setOpenTimeline(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <span className="font-mono-tabular text-xs text-[#94A3B8]">
          {activeFactions.length} Active Factions · Allegiance: {currentFaction?.shortName ?? state.factionId} ·{' '}
          <span className={galacticState.timelineMode === 'divergent' ? 'text-[#38BDF8] font-semibold' : 'text-[#E0A43E]'}>
            {galacticState.timelineMode === 'divergent' ? 'Divergent Timeline Active' : 'Canonical Timeline'}
          </span>
        </span>
        <button
          type="button"
          onClick={() => setAll(!allExpanded)}
          className="min-h-[36px] rounded-lg border border-[#253142] bg-[#111720] px-3 text-xs font-semibold text-[#CBD5E1] hover:border-[#E0A43E] hover:text-white whitespace-nowrap"
        >
          {allExpanded ? 'Collapse All' : 'Expand All Categories'}
        </button>
      </div>

      {/* 1. Current Era Overview & Lore Briefing */}
      {era && (
        <CollapsibleSection
          testId="factions-era-overview"
          title={era.name}
          subtitle={`${formatGalacticYear(era.startYear)} – ${formatGalacticYear(era.endYear)} · ${era.currencyName}`}
          meta={
            galacticState.timelineMode === 'divergent'
              ? `Divergence ×${galacticState.divergenceCount}`
              : formatGalacticYear(state.currentYear)
          }
          metaAccentClass={galacticState.timelineMode === 'divergent' ? 'text-[#38BDF8]' : 'text-[#E0A43E]'}
          icon={<Compass className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={openEraOverview}
          onToggle={() => setOpenEraOverview((v) => !v)}
        >
          <div>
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
                <div className="font-display text-2xl font-bold tracking-wide text-white">
                  {era.name}
                </div>
              </div>
            </div>
            <div className="p-4 sm:p-5 space-y-3">
              {galacticState.activeAlternateEra && (
                <div
                  data-testid="factions-alternate-timeline-banner"
                  className="rounded-xl border border-[#38BDF8]/50 bg-[#0D1E2E] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                      <GitBranch className="w-3.5 h-3.5 shrink-0" />
                      Procedural Alternate Era · Diverged in {formatGalacticYear(galacticState.activeAlternateEra.divergedYear)}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#F4D18C]">
                      Architect: {galacticState.activeAlternateEra.founderTitle} {galacticState.activeAlternateEra.founderName}
                    </span>
                  </div>
                  <p className="text-xs text-[#BAE6FD] leading-relaxed">
                    {galacticState.activeAlternateEra.loreTradition} — Predetermined era shifts have been superseded by your high-tier sovereign trajectory.
                  </p>
                </div>
              )}

              <p className="text-sm text-[#B2C0D0] leading-relaxed">{era.summary}</p>

              {/* Planetary Sovereignty Matrix */}
              {effectivePlanets.length > 0 && (
                <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                      <Globe2 className="w-3.5 h-3.5 shrink-0" />
                      Galactic Planetary Control ({Object.keys(galacticState.planetControlOverrides).length} Annexed / Flipped)
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                      Your Impact: {tierAuthority.impactPct}% ({tierAuthority.scopeLabel})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {effectivePlanets.map((pl) => {
                      const ctrlFac = getFactionById(catalog, pl.controlling_faction);
                      const isFlipped = Boolean(galacticState.planetControlOverrides[pl.id]);
                      return (
                        <span
                          key={pl.id}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tabular text-[11px] ${
                            isFlipped
                              ? 'border-[#38BDF8]/60 bg-[#102538] text-[#E0F2FE]'
                              : 'border-[#1E2937] bg-[#121A24] text-[#9FB0C3]'
                          }`}
                        >
                          <strong className="text-white">{pl.name}:</strong>{' '}
                          <span>{ctrlFac?.shortName ?? pl.controlling_faction}</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {eraLore[0] && (
                <div className="rounded-xl border border-[#1E2937] bg-[#0D131B] p-3.5 space-y-1.5">
                  <div className="text-xs font-semibold text-[#4EA8DE] inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {eraLore[0].title}
                  </div>
                  <p className="text-xs text-[#A5B4C6] leading-relaxed">{eraLore[0].body}</p>
                </div>
              )}
              {currentFaction && (
                <p className="text-xs text-[#94A3B8] border-t border-[#1E2937] pt-3">
                  Current Allegiance Protocol ({currentFaction.shortName}): {currentFaction.defectionRules.loreNote}
                </p>
              )}
            </div>
          </div>
        </CollapsibleSection>
      )}

      {/* 2. Active Factions Standing, Lore & Defection */}
      <CollapsibleSection
        testId="factions-list-section"
        title="Active Galactic Factions"
        subtitle="Inspect faction doctrines, galactic hegemony, rank ladders, standing meters, or defect to rival banners"
        meta={`${activeFactions.length} Powers`}
        metaAccentClass="text-[#4EA8DE]"
        icon={<Shield className="w-5 h-5 text-[#4EA8DE]" aria-hidden="true" />}
        open={openFactions}
        onToggle={() => setOpenFactions((v) => !v)}
      >
        <div className="divide-y divide-[#1E2937]">
          {activeFactions.map((fac) => {
            const rep = state.factionRep[fac.id] ?? 0;
            const standing = getReputationStanding(rep);
            const hegemony = galacticState.factionPowerBalance[fac.id] ?? 50;
            const isAligned = state.factionId === fac.id;
            const defectCheck = canDefectToFaction(state, fac.id, catalog);
            const barPercent = Math.round(((rep + 100) / 200) * 100);
            const facLore = getLoreForFaction(fac.id, catalog);
            const loreOpen = Boolean(expandedFactionLore[fac.id]);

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
                      <span className="font-mono-tabular text-xs text-[#38BDF8]">
                        Hegemony {hegemony}%
                      </span>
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

                {/* Expandable Faction Lore & Doctrine */}
                {facLore.length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedFactionLore((prev) => ({ ...prev, [fac.id]: !prev[fac.id] }))
                      }
                      aria-expanded={loreOpen}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE] hover:text-[#7CC4EE]"
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{loreOpen ? 'Hide Doctrine & Lore' : `Read Doctrine & Lore (${facLore.length})`}</span>
                      {loreOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                    {loreOpen && (
                      <div className="mt-2 space-y-2 rounded-xl border border-[#1E2937] bg-[#0D131B] p-3">
                        {facLore.map((entry) => (
                          <div key={entry.id} className="space-y-1 text-xs">
                            <div className="font-semibold text-white">{entry.title}</div>
                            <p className="text-[#9FB0C3] leading-relaxed">{entry.body}</p>
                            {entry.keyFigures.length > 0 && (
                              <div className="font-mono-tabular text-[11px] text-[#E0A43E]">
                                Notable Figures: {entry.keyFigures.join(' · ')}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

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
      </CollapsibleSection>

      {/* 3. Galactic Historical Timeline */}
      {era && (
        <CollapsibleSection
          testId="factions-timeline-section"
          title="Era Historical Timeline"
          subtitle="Canonical turning points across your current galactic epoch"
          meta={`${era.galacticMilestones.filter((m) => state.currentYear >= m.year).length}/${era.galacticMilestones.length} Reached`}
          icon={<History className="w-5 h-5 text-[#E0A43E]" aria-hidden="true" />}
          open={openTimeline}
          onToggle={() => setOpenTimeline((v) => !v)}
        >
          <div className="px-4 sm:px-5 divide-y divide-[#1E2937]">
            {era.galacticMilestones.map((ms, idx) => {
              const reached = state.currentYear >= ms.year;
              return (
                <div key={`${era.id}_${ms.year}_${ms.title}_${idx}`} className="py-3 space-y-1">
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
        </CollapsibleSection>
      )}
    </div>
  );
});
