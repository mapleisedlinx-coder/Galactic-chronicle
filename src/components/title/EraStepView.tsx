import { eraContinuity } from '../../engine/loreVisuals';
import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { FactionCrestSvg } from '../FactionAndRankSvg';
import { factionArt } from '../../engine/starlanes';
import { colorsFor } from '../../engine/flightDeck';
import { Minus, Plus } from 'lucide-react';
import { formatGalacticYear, resolveFactionDossier } from '../../engine/engine';
import { FactionDossierView } from '../FactionDossierView';
import { playDatapadTone } from '../../engine/sound';
import type { useTitleScreen } from './useTitleScreen';

type Props = Pick<ReturnType<typeof useTitleScreen>,
  | 'catalog'
  | 'viewMode'
  | 'setStartingYear'
  | 'factionId'
  | 'setFactionId'
  | 'originId'
  | 'setOriginId'
  | 'originCategoryFilter'
  | 'setOriginCategoryFilter'
  | 'originCategories'
  | 'originTraits'
  | 'selectedEra'
  | 'activeFactions'
  | 'minEraYear'
  | 'maxEraYear'
  | 'clampedStartYear'
  | 'hasYearRange'
  | 'yearMilestoneShortcuts'
  | 'activeMilestoneAtYear'
  | 'selectedFaction'
  | 'selectedFactionDossier'
  | 'selectedOrigin'
  | 'filteredOrigins'
  | 'selectedOriginCategoryLabel'
  | 'selectedOriginEraFlavor'
  | 'selectedOriginActiveRep'
  | 'handleSelectEra'
  | 'handleStepYear'
>;

export function EraStepView({ panel }: { panel: Props }) {
  const {
    catalog,
    viewMode,
    setStartingYear,
    factionId,
    setFactionId,
    originId,
    setOriginId,
    originCategoryFilter,
    setOriginCategoryFilter,
    originCategories,
    originTraits,
    selectedEra,
    activeFactions,
    minEraYear,
    maxEraYear,
    clampedStartYear,
    hasYearRange,
    yearMilestoneShortcuts,
    activeMilestoneAtYear,
    selectedFaction,
    selectedFactionDossier,
    selectedOrigin,
    filteredOrigins,
    selectedOriginCategoryLabel,
    selectedOriginEraFlavor,
    selectedOriginActiveRep,
    handleSelectEra,
    handleStepYear,
  } = panel;

  const eraRail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const rail = eraRail.current;
    const card = rail?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (!rail || !card) return;
    rail.scrollLeft += card.getBoundingClientRect().left - rail.getBoundingClientRect().left;
  }, [viewMode, selectedEra.id]);

  return (
    <>
          {viewMode === 'step1' && (
            <div className="space-y-6" data-testid="creator-step-1">
              <section className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-2xl font-bold text-[#ECEFF4]">
                    01. Select Galactic Era
                  </h2>
                  <span className="font-mono-tabular text-xs text-[#D98A2B]">
                    {formatGalacticYear(clampedStartYear)}
                  </span>
                </div>

                <select className="fd-era-index" aria-label="Jump to era" value={selectedEra.id}
                  onChange={event => handleSelectEra(event.target.value)}>
                  {catalog.eras.map(era => <option key={era.id} value={era.id}>{era.name} · {eraContinuity(era.id)}</option>)}
                </select>
                <div className="fd-era-rail" ref={eraRail}>
                  {catalog.eras.map((era) => {
                    const active = era.id === selectedEra.id;
                    return (
                      <button
                        key={era.id} aria-pressed={active}
                        style={era.bannerImage ? {backgroundImage: 'linear-gradient(0deg,#050a14 3%,#080f1cba 46%,transparent 100%),url("' + new URL(era.bannerImage, document.baseURI).href + '")'} : undefined}
                        type="button"
                        data-testid={`era-card-${era.id}`}
                        onClick={() => handleSelectEra(era.id)}
                        className={`text-left rounded-lg border p-3.5 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#171D26]'
                            : 'border-white/[0.1] bg-[#11151B] hover:border-white/[0.24]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-lg font-bold text-[#ECEFF4] truncate">
                            {era.name} <span className="text-xs font-normal opacity-80">· {eraContinuity(era.id)}</span>
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#D98A2B] shrink-0">
                            {formatGalacticYear(era.startYear)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#96A3B3] line-clamp-2 leading-snug">
                          {era.summary}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Starting Year Control */}
                {hasYearRange && (
                  <div className="rounded-lg border border-white/[0.1] bg-[#11151B] p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#ECEFF4]">Starting Year</div>
                        <div className="font-mono-tabular text-[11px] text-[#96A3B3]">
                          {activeMilestoneAtYear
                            ? `Flashpoint: ${activeMilestoneAtYear.title}`
                            : `${formatGalacticYear(minEraYear)} to ${formatGalacticYear(maxEraYear)}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStepYear(-5)}
                          className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] font-mono-tabular text-xs text-[#CBD5E1]"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepYear(-1)}
                          aria-label="Decrease starting year"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md border border-white/[0.12] bg-[#090B0E] text-[#CBD5E1]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[78px] text-center font-mono-tabular text-sm font-bold text-[#D98A2B]">
                          {formatGalacticYear(clampedStartYear)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleStepYear(1)}
                          aria-label="Increase starting year"
                          className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-md border border-white/[0.12] bg-[#090B0E] text-[#CBD5E1]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepYear(5)}
                          className="min-h-[38px] px-2.5 rounded-md border border-white/[0.12] bg-[#090B0E] font-mono-tabular text-xs text-[#CBD5E1]"
                        >
                          +5
                        </button>
                      </div>
                    </div>
                    {yearMilestoneShortcuts.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.06]">
                        {yearMilestoneShortcuts.map((ms) => (
                          <button
                            key={ms.year}
                            type="button"
                            onClick={() => {
                              playDatapadTone('nav');
                              setStartingYear(ms.year);
                            }}
                            className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-medium ${
                              clampedStartYear === ms.year
                                ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                                : 'border-white/[0.08] bg-[#090B0E] text-[#96A3B3] hover:text-white'
                            }`}
                          >
                            {formatGalacticYear(ms.year)} · {ms.title}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Starting Faction */}
              <section className="space-y-2.5">
                <h3 className="font-display text-xl font-bold text-[#ECEFF4]">
                  Starting Allegiance
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {activeFactions.map((fac) => {
                    const active = fac.id === factionId;
                    const facDossier = resolveFactionDossier(fac, selectedEra.id, catalog);
                    return (
                      <button
                        key={fac.id}
                        data-livery={fac.id} aria-pressed={active}
                        style={{ '--fd-light': colorsFor(fac.id).light } as CSSProperties}
                        type="button"
                        onClick={() => {
                          playDatapadTone('nav');
                          setFactionId(fac.id);
                        }}
                        className={`min-h-[48px] text-left rounded-lg border px-3 py-2.5 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#171D26] text-[#ECEFF4]'
                            : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                        }`}
                      >
                        <img className="sl-banner" src={factionArt(fac.id,selectedEra.id)} loading="lazy" alt=""/>
                        <FactionCrestSvg factionId={fac.id} size={34} framed={false} />
                        <span><strong>{fac.name}</strong>
                        <small>Led by {facDossier.activeLeader.name}</small></span>
                      </button>
                    );
                  })}
                </div>

                {selectedFaction && selectedFactionDossier && (
                  <FactionDossierView
                    key={`${selectedEra.id}-${selectedFaction.id}`}
                    faction={selectedFaction}
                    dossier={selectedFactionDossier}
                    eraName={selectedEra.name}
                    mode="creator"
                  />
                )}
              </section>

              {/* Origin Background */}
              <section className="space-y-3" data-testid="origin-picker-section">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#ECEFF4]">Origin Background</h3>
                  <span className="font-mono-tabular text-[11px] text-[#96A3B3]">
                    {filteredOrigins.length} of {originTraits.length} origins
                  </span>
                </div>

                {/* Single-line Horizontal Category Filter Tabs */}
                <div
                  role="tablist"
                  aria-label="Origin background categories"
                  className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={originCategoryFilter === 'all'}
                    data-testid="origin-cat-all"
                    onClick={() => {
                      playDatapadTone('nav');
                      setOriginCategoryFilter('all');
                    }}
                    className={`min-h-[44px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      originCategoryFilter === 'all'
                        ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                        : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                    }`}
                  >
                    All ({originTraits.length})
                  </button>
                  {originCategories.map((cat) => {
                    const active = originCategoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`origin-cat-${cat.id}`}
                        onClick={() => {
                          playDatapadTone('nav');
                          setOriginCategoryFilter(cat.id);
                        }}
                        className={`min-h-[44px] px-3 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#D98A2B]/15 text-[#F4D18C]'
                            : 'border-white/[0.1] bg-[#11151B] text-[#96A3B3] hover:text-white'
                        }`}
                      >
                        {cat.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Compact Selection Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {filteredOrigins.map((origin) => {
                    const active = origin.id === originId;
                    const statParts: string[] = [];
                    if (origin.statBonuses.intellect) {
                      statParts.push(
                        `${origin.statBonuses.intellect > 0 ? '+' : ''}${origin.statBonuses.intellect} INT`
                      );
                    }
                    if (origin.statBonuses.combat) {
                      statParts.push(
                        `${origin.statBonuses.combat > 0 ? '+' : ''}${origin.statBonuses.combat} CMB`
                      );
                    }
                    if (origin.statBonuses.charisma) {
                      statParts.push(
                        `${origin.statBonuses.charisma > 0 ? '+' : ''}${origin.statBonuses.charisma} CHR`
                      );
                    }
                    if (origin.statBonuses.health) {
                      statParts.push(
                        `${origin.statBonuses.health > 0 ? '+' : ''}${origin.statBonuses.health} HLT`
                      );
                    }
                    if (origin.statBonuses.morale) {
                      statParts.push(
                        `${origin.statBonuses.morale > 0 ? '+' : ''}${origin.statBonuses.morale} MRL`
                      );
                    }
                    if (origin.forceAffinityBonus > 0) {
                      statParts.push(`+${Math.round(origin.forceAffinityBonus * 100)}% Force`);
                    }

                    return (
                      <button
                        key={origin.id}
                        type="button"
                        data-testid={`origin-card-${origin.id}`}
                        onClick={() => {
                          playDatapadTone('nav');
                          setOriginId(origin.id);
                        }}
                        className={`min-h-[44px] text-left rounded-lg border px-3 py-2.5 transition-colors ${
                          active
                            ? 'border-[#D98A2B] bg-[#171D26]'
                            : 'border-white/[0.1] bg-[#11151B] hover:border-white/[0.22]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-bold text-[#ECEFF4] truncate">
                            {origin.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-[#D98A2B] shrink-0">
                            {origin.startingCreditsBonus >= 0 ? '+' : ''}
                            {origin.startingCreditsBonus.toLocaleString()} cr
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#96A3B3] leading-snug line-clamp-1">
                          {origin.tagline}
                        </p>
                        {statParts.length > 0 && (
                          <div className="mt-1 font-mono-tabular text-[11px] text-[#7D91A8] truncate">
                            {statParts.join(' · ')}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Live Era-Reactive Selected Origin Dossier */}
                <div
                  data-testid="selected-origin-dossier"
                  className="rounded-lg border border-white/[0.12] bg-[#11151B] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.08] pb-2">
                    <div className="min-w-0">
                      <div className="font-mono-tabular text-[11px] text-[#D98A2B]">
                        ORIGIN DOSSIER · {selectedOriginCategoryLabel.toUpperCase()}
                      </div>
                      <div className="text-sm font-bold text-[#ECEFF4]">
                        {selectedOrigin.name}
                      </div>
                    </div>
                    <div className="font-mono-tabular text-xs text-[#F4D18C] whitespace-nowrap">
                      {selectedOrigin.startingCreditsBonus >= 0 ? '+' : ''}
                      {selectedOrigin.startingCreditsBonus.toLocaleString()} cr
                      {selectedOrigin.forceAffinityBonus > 0
                        ? ` · +${Math.round(selectedOrigin.forceAffinityBonus * 100)}% Force Odds`
                        : ''}
                    </div>
                  </div>

                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {selectedOriginEraFlavor}
                  </p>

                  <div className="pt-1 border-t border-white/[0.06] space-y-1 text-[11px]">
                    <div className="font-mono-tabular text-[#8FA0B5]">
                      Era Standing ({selectedEra.name}):
                    </div>
                    {selectedOriginActiveRep.length > 0 ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular">
                        {selectedOriginActiveRep.map((rep) => (
                          <span
                            key={rep.factionId}
                            className={rep.delta >= 0 ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}
                          >
                            {rep.factionShortName} {rep.delta >= 0 ? `+${rep.delta}` : rep.delta}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="font-mono-tabular text-[#7B8BA0]">
                        Neutral standing across active factions in this era
                      </div>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}
    </>
  );
}
