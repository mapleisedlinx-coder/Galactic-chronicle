import { conditions, skies } from '../engine/immersion';
import { landscape } from '../engine/reimagined';
import { Weather } from './Weather';
import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Home,
  Lock,
  Navigation,
  Rocket,
  Search,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  CharacterState,
  GameCatalog,
  QuickTravelReachStatus,
  VenueTypeId,
} from '../engine/types';
import {
  ADULT_AGE,
  computeAllPlanetsMarketDemand,
  computeLoreMasterySummary,
  ensureGalacticTimelineState,
  formatMarketMultiplierPct,
  getEraAdjustedTravelCost,
  getEraClimateProfile,
  getFactionById,
  getLoreForPlanet,
  getQuickTravelSummary,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
  VENUE_SHORT_LABELS,
} from '../engine/engine';
import {
  matchesGalaxyMapFilter,
  type GalaxyMapFilter,
} from '../engine/galaxyMapViewport';
import { InteractiveGalaxyHolomap } from './InteractiveGalaxyHolomap';
import { SceneBackdropBanner } from './SceneBackdropBanner';
import { resolvePlanetBiomeVisual } from '../engine/visualAtmosphere';
import { getPlanetTravelPreview } from '../engine/worldStoryEngine';
import { evaluateBorderShiftImpact } from '../engine/borderShiftImpact';

interface QuickTravelPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onTravelPlanet: (planetId: string) => void;
  onScrollToShipyard?: () => void;
  onOpenGalaxyMap?: () => void;
  recentPlanetIds?: string[];
  bookmarkedPlanetIds?: string[];
  onToggleBookmarkPlanet?: (planetId: string) => void;
  embedded?: boolean;
}

function getStatusColors(status: QuickTravelReachStatus): {
  dotFill: string;
  badgeClass: string;
  cardClass: string;
  statusText: string;
} {
  switch (status) {
    case 'home_base':
      return {
        dotFill: '#E0A43E',
        badgeClass: 'text-[#F5C96B]',
        cardClass: 'border-[#E0A43E]/75 bg-gradient-to-br from-[#201A10] to-[#12161E]',
        statusText: 'Home Base',
      };
    case 'ship_direct':
      return {
        dotFill: '#4EA8DE',
        badgeClass: 'text-[#8CD1FF]',
        cardClass: 'border-[#25445E] bg-[#101A26]',
        statusText: 'Ship Reachable',
      };
    case 'commercial':
      return {
        dotFill: '#4EBA87',
        badgeClass: 'text-[#7BE0B0]',
        cardClass: 'border-[#223B36] bg-[#101A1B]',
        statusText: 'Commercial',
      };
    case 'insufficient_credits':
      return {
        dotFill: '#7B8BA0',
        badgeClass: 'text-[#94A3B8]',
        cardClass: 'border-[#253142] bg-[#111720]',
        statusText: 'Low Credits',
      };
    case 'locked_ship':
    default:
      return {
        dotFill: '#A84252',
        badgeClass: 'text-[#F29BA7]',
        cardClass: 'border-[#47252C] bg-[#171115]',
        statusText: 'Ship-Locked',
      };
  }
}

export const QuickTravelPanel: React.FC<QuickTravelPanelProps> = ({
  state,
  catalog,
  onTravelPlanet,
  onScrollToShipyard,
  onOpenGalaxyMap,
  recentPlanetIds = [],
  bookmarkedPlanetIds = [],
  onToggleBookmarkPlanet,
  embedded = false,
}) => {
  const summary = useMemo(
    () => getQuickTravelSummary(state, catalog),
    [state, catalog]
  );
  const eraClimate = useMemo(() => getEraClimateProfile(state.eraId), [state.eraId]);
  const loreMastery = useMemo(() => computeLoreMasterySummary(state, catalog), [state, catalog]);
  const shipFare = useMemo(() => getEraAdjustedTravelCost(150, state.eraId), [state.eraId]);
  const linerFare = useMemo(() => getEraAdjustedTravelCost(650, state.eraId), [state.eraId]);
  const effectiveCheckpointPct = Math.round(
    Math.max(0.03, eraClimate.checkpointInspectionChance - loreMastery.checkpointRiskReduction) * 100
  );
  const fareDeltaPct = Math.round((eraClimate.travelFareMultiplier - 1) * 100);

  const [mapFilter, setMapFilter] = useState<GalaxyMapFilter>('all');
  const [selectedPlanetId, setSelectedPlanetId] = useState<string | null>(null);
  const [showAllCards, setShowAllCards] = useState(false);
  const [showPlanetLore, setShowPlanetLore] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const galacticState = ensureGalacticTimelineState(state, catalog);
  const flippedMap = galacticState.planetControlOverrides ?? {};
  const activeSieges = state.activeSieges ?? [];

  const siegeByPlanetId = useMemo(() => {
    const map = new Map<string, (typeof activeSieges)[number]>();
    for (const s of activeSieges) {
      map.set(s.planetId, s);
    }
    return map;
  }, [activeSieges]);

  const besiegedIdSet = useMemo(
    () => new Set(activeSieges.map((s) => s.planetId)),
    [activeSieges]
  );

  const activeSelectedEntry = useMemo(() => {
    if (selectedPlanetId) {
      const found = summary.entries.find((e) => e.planet.id === selectedPlanetId);
      if (found) return found;
    }
    return (
      summary.entries.find((e) => e.canJumpNow) ??
      summary.entries.find((e) => !e.isHomeBase) ??
      summary.entries[0] ??
      null
    );
  }, [selectedPlanetId, summary.entries]);

  const searchNorm = searchQuery.trim().toLowerCase();
  const filteredEntries = useMemo(() => {
    const statusOrder: Record<QuickTravelReachStatus, number> = {
      home_base: 0,
      ship_direct: 1,
      commercial: 2,
      insufficient_credits: 3,
      locked_ship: 4,
    };
    return summary.entries
      .filter((entry) => {
        if (!matchesGalaxyMapFilter(entry, mapFilter, flippedMap, besiegedIdSet)) return false;
        if (!searchNorm) return true;
        return (
          entry.planet.name.toLowerCase().includes(searchNorm) ||
          entry.planet.region.toLowerCase().includes(searchNorm) ||
          (entry.planet.gridCoord ?? '').toLowerCase().includes(searchNorm) ||
          entry.controllerName.toLowerCase().includes(searchNorm)
        );
      })
      .sort((a, b) => statusOrder[a.status] - statusOrder[b.status]);
  }, [summary.entries, mapFilter, flippedMap, besiegedIdSet, searchNorm]);

  const marketDemandByPlanet = useMemo(
    () => computeAllPlanetsMarketDemand(state, catalog),
    [state, catalog]
  );

  const bookmarkedSet = useMemo(() => new Set(bookmarkedPlanetIds), [bookmarkedPlanetIds]);

  const quickPins = useMemo(() => {
    const byId = new Map(summary.entries.map((e) => [e.planet.id, e]));
    const seen = new Set<string>();
    const list: Array<{ id: string; name: string; bookmarked: boolean; isCurrent: boolean }> = [];
    for (const id of bookmarkedPlanetIds) {
      const entry = byId.get(id);
      if (entry && !seen.has(id)) {
        seen.add(id);
        list.push({ id, name: entry.planet.name, bookmarked: true, isCurrent: entry.isHomeBase });
      }
    }
    for (const id of recentPlanetIds) {
      const entry = byId.get(id);
      if (entry && !seen.has(id)) {
        seen.add(id);
        list.push({ id, name: entry.planet.name, bookmarked: false, isCurrent: entry.isHomeBase });
      }
    }
    return list.slice(0, 8);
  }, [summary.entries, bookmarkedPlanetIds, recentPlanetIds]);

  if (summary.entries.length === 0) return null;

  const visibleCards =
    mapFilter === 'all' && !showAllCards && !searchNorm
      ? filteredEntries.slice(0, 6)
      : filteredEntries;

  const selectedColors = activeSelectedEntry
    ? getStatusColors(activeSelectedEntry.status)
    : null;
  const selectedSiege = activeSelectedEntry
    ? siegeByPlanetId.get(activeSelectedEntry.planet.id)
    : undefined;
  const selectedFlipped = activeSelectedEntry
    ? Boolean(flippedMap[activeSelectedEntry.planet.id])
    : false;
  const selectedMarketDemand = activeSelectedEntry
    ? marketDemandByPlanet.get(activeSelectedEntry.planet.id) ?? null
    : null;

  const WrapperTag = embedded ? 'div' : 'section';
  const selectedPlanetLore = activeSelectedEntry
    ? getLoreForPlanet(activeSelectedEntry.planet.id, catalog)
    : [];

  return (
    <WrapperTag
      data-testid="quick-travel-panel"
      data-no-swipe="true"
      className={
        embedded
          ? 'bg-[#0F1622] overflow-hidden'
          : 'rounded-2xl border border-[#26384E] bg-[#0F1622] overflow-hidden shadow-lg shadow-black/30'
      }
    >
      {/* Top Datapad Header */}
      <div className="px-4 sm:px-5 py-4 border-b border-[#1E2C3E] space-y-3">
        {!embedded && (
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white inline-flex items-center gap-2">
                <Compass className="w-5 h-5 text-[#4EA8DE] shrink-0" aria-hidden="true" />
                Quick-Travel Astrogation
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Pinch, drag, or tap any charted world on the holomap to inspect routes and jump
              </p>
            </div>
            {summary.homeBasePlanet && (
              <div
                data-testid="home-base-pill"
                className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-[#F6D07C]"
              >
                <Home className="w-3.5 h-3.5 text-[#E0A43E] shrink-0" aria-hidden="true" />
                <span>Home Base: {summary.homeBasePlanet.name}</span>
              </div>
            )}
          </div>
        )}

        {/* Visual Summary KPI Strip (Home Base vs. Reachable vs. Fleet Hyperdrive) */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#E0A43E]/40 bg-[#1B160D] px-2 sm:px-2.5 py-2 min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#D4A654]">
              Home Base
            </div>
            <div className="text-[11px] sm:text-sm font-bold text-white truncate mt-0.5">
              {summary.homeBasePlanet?.name ?? 'Unknown'}
            </div>
            <div className="font-mono-tabular text-[10px] text-[#C5A467] truncate">
              {summary.homeBasePlanet?.region ?? '—'}
            </div>
          </div>

          <div className="rounded-xl border border-[#284863] bg-[#0E1B28] px-2 sm:px-2.5 py-2 min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7DC3EE]">
              Reachable
            </div>
            <div
              data-testid="quick-travel-reachable-count"
              className="font-mono-tabular text-[11px] sm:text-sm font-bold text-white truncate mt-0.5"
            >
              {summary.reachableCount}/{summary.entries.length - 1} Worlds
            </div>
            <div className="font-mono-tabular text-[10px] text-[#88B2CC] truncate">
              {summary.hasHyperdrive ? `${shipFare} cr Ship` : `${linerFare} cr Liner`}
            </div>
          </div>

          <div className="rounded-xl border border-[#253447] bg-[#111924] px-2 sm:px-2.5 py-2 min-w-0">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#94A3B8]">
              Fleet Drive
            </div>
            <div
              data-testid="quick-travel-fleet-status"
              className="text-[11px] sm:text-sm font-bold text-white truncate mt-0.5"
            >
              {summary.bestHyperdriveShip
                ? `Class ${summary.bestHyperdriveShip.hyperdrive_rating}`
                : summary.ownedStarships.length > 0
                  ? 'Sublight'
                  : 'None'}
            </div>
            <div className="font-mono-tabular text-[10px] text-[#8FA0B5] truncate">
              {summary.canReachUnknownRegions
                ? 'All Sectors'
                : summary.lockedCount > 0
                  ? `${summary.lockedCount} Locked`
                  : 'Liner Only'}
            </div>
          </div>
        </div>

        {/* Owned Starship Fleet Banner */}
        <div className="rounded-xl border border-[#1E2C3E] bg-[#0B111B] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Rocket
              className={`w-4 h-4 shrink-0 ${
                summary.hasHyperdrive ? 'text-[#4EA8DE]' : 'text-[#94A3B8]'
              }`}
              aria-hidden="true"
            />
            <div className="text-xs text-[#C6D3E3] leading-snug min-w-0">
              {summary.bestHyperdriveShip ? (
                <>
                  Active Jump Vessel:{' '}
                  <span className="font-semibold text-white">
                    {summary.bestHyperdriveShip.name}
                  </span>{' '}
                  <span className="font-mono-tabular text-[#4EA8DE]">
                    (Class {summary.bestHyperdriveShip.hyperdrive_rating})
                  </span>
                  {summary.canReachUnknownRegions
                    ? ' · Full galactic & Unknown Regions access.'
                    : ` · Unknown Regions require Class ≤ ${UNKNOWN_REGIONS_MAX_HYPERDRIVE}.`}
                </>
              ) : summary.ownedStarships.length > 0 ? (
                <>
                  Hangar holds sublight craft only ({summary.ownedStarships.map((s) => s.name).join(', ')}).
                  Commercial passage active; Unknown Regions locked.
                </>
              ) : (
                <>
                  No personal hyperdrive starship owned. Traveling via commercial starliners ({linerFare} cr);
                  Unknown Regions require a Class ≤ {UNKNOWN_REGIONS_MAX_HYPERDRIVE} ship.
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(!summary.canReachUnknownRegions || summary.ownedStarships.length === 0) &&
              onScrollToShipyard && (
                <button
                  type="button"
                  onClick={onScrollToShipyard}
                  className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/50 bg-[#231A0F] text-xs font-semibold text-[#F4D18C] hover:border-[#E0A43E] whitespace-nowrap shrink-0"
                >
                  Open Shipyard
                </button>
              )}
            {onOpenGalaxyMap && (
              <button
                type="button"
                data-testid="quick-travel-open-galaxy-map-btn"
                onClick={onOpenGalaxyMap}
                className="min-h-[44px] px-3 rounded-lg border border-[#284863] bg-[#0F1D2C] text-xs font-semibold text-[#9ED8FF] hover:border-[#4EA8DE] whitespace-nowrap shrink-0"
              >
                Tactical Galaxy Map
              </button>
            )}
          </div>
        </div>

        {/* Concise Era Transit Advisory */}
        <div
          data-testid="quick-travel-era-advisory"
          className="rounded-lg border border-white/[0.08] bg-[#0B111B] px-3 py-2 font-mono-tabular text-[11px] text-[#9FB0C3] flex flex-wrap items-center gap-x-2.5 gap-y-0.5"
        >
          <span className="text-[#E0A43E] font-semibold">{eraClimate.activeConditionTitle}</span>
          <span>
            · Fares{' '}
            {fareDeltaPct === 0
              ? 'Standard'
              : fareDeltaPct > 0
                ? `+${fareDeltaPct}%`
                : `${fareDeltaPct}%`}
          </span>
          <span>· Checkpoint Sweep {effectiveCheckpointPct}%</span>
          {eraClimate.forcePressure === 'hunted' && state.forceSensitive && (
            <span className="text-[#FCA5A5]">· Inquisitor Port Patrols Active</span>
          )}
        </div>

        {/* Bookmarked & Recent Worlds Quick-Pin Strip */}
        {quickPins.length > 0 && (
          <div
            data-testid="quick-travel-pins-bar"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#7D91A8] shrink-0">
              Pinned:
            </span>
            {quickPins.map((pin) => {
              const isSelected = activeSelectedEntry?.planet.id === pin.id;
              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => {
                    setSelectedPlanetId(pin.id);
                    setShowPlanetLore(false);
                  }}
                  className={`min-h-[44px] px-3 rounded-md border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                    isSelected
                      ? 'border-[#D98A2B] bg-[#211A10] text-[#F4D18C]'
                      : 'border-white/[0.1] bg-[#0B111B] text-[#CBD5E1] hover:border-[#4EA8DE]'
                  }`}
                >
                  {pin.bookmarked && (
                    <Star className="w-3 h-3 text-[#E0A43E] fill-[#E0A43E] shrink-0" aria-hidden="true" />
                  )}
                  <span>{pin.name}</span>
                  {pin.isCurrent && (
                    <span className="font-mono-tabular text-[9px] text-[#E0A43E]">Here</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Zoomable, Pannable Interactive Galactic Holomap */}
      <div className="px-3 sm:px-5 pt-3 pb-3 bg-gradient-to-b from-[#090F18] to-[#0D1522] border-b border-[#1E2C3E]">
        <InteractiveGalaxyHolomap
          state={state}
          catalog={catalog}
          entries={summary.entries}
          selectedPlanetId={activeSelectedEntry?.planet.id ?? null}
          onSelectPlanet={(planetId) => {
            setSelectedPlanetId(planetId);
            setShowPlanetLore(false);
          }}
          onTravelPlanet={onTravelPlanet}
          onScrollToShipyard={onScrollToShipyard}
          defaultColorMode="reachability"
          filter={mapFilter}
          onFilterChange={setMapFilter}
          svgTestId="quick-travel-holomap"
          nodeTestIdPrefix="holomap-node-"
          filterTestIdPrefix="quick-travel-map-filter-"
          showRegionFilterBar={true}
          showFactionLegend={true}
        />
      </div>

      {/* Selected Planet Quick-Jump Card */}
      {activeSelectedEntry && selectedColors && (
        <div
          data-testid="quick-travel-selected-card"
          className="px-4 sm:px-5 py-3.5 border-b border-[#1E2C3E] bg-[#111A27] space-y-2.5"
        >
          {(() => {
            const forecast = conditions(activeSelectedEntry.planet.id,state.currentYear);
            const biomeVisual = resolvePlanetBiomeVisual(
              activeSelectedEntry.planet.id,
              activeSelectedEntry.planet.name,
              activeSelectedEntry.planet.region
            );
            const planetGallery = summary.entries.map((entry) => {
              const vis = resolvePlanetBiomeVisual(
                entry.planet.id,
                entry.planet.name,
                entry.planet.region
              );
              return {
                kind: 'image' as const,
                src: landscape(entry.planet),
                alt: vis.altText,
                title: entry.planet.name,
                subtitle: `${entry.planet.region} · ${vis.biomeLabel} · ${entry.controllerName}`,
                accentHex: vis.accentHex,
                fallbackGradient: vis.fallbackGradient,
              };
            });
            const planetIdx = Math.max(
              0,
              summary.entries.findIndex((e) => e.planet.id === activeSelectedEntry.planet.id)
            );
            return (
              <SceneBackdropBanner
                src={landscape(activeSelectedEntry.planet)}
                environment={<Weather cue={{stage:'Surface',sky:forecast.sky,light:forecast.light}}/>}
                alt={biomeVisual.altText}
                accentHex={biomeVisual.accentHex}
                fallbackGradient={biomeVisual.fallbackGradient}
                heightClass="h-24 sm:h-28"
                lightboxTitle={activeSelectedEntry.planet.name}
                lightboxSubtitle={`${activeSelectedEntry.planet.region} · ${biomeVisual.biomeLabel}`}
                lightboxGallery={planetGallery}
                lightboxIndex={planetIdx}
              >
                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#CBD5E1]">
                      {activeSelectedEntry.planet.region} · {forecast.light} · {skies[forecast.sky][0]}
                    </div>
                    <div className="font-display text-base sm:text-lg font-bold text-white truncate">
                      {activeSelectedEntry.planet.name}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[#CBD5E1] shrink-0">
                    {activeSelectedEntry.controllerName}
                  </span>
                </div>
              </SceneBackdropBanner>
            );
          })()}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="font-display text-xl font-bold tracking-wide text-white">
                  {activeSelectedEntry.planet.name}
                </h3>
                <span
                  className={`inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold ${selectedColors.badgeClass}`}
                >
                  {activeSelectedEntry.isHomeBase && (
                    <Home className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  {activeSelectedEntry.status === 'locked_ship' && (
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  {selectedColors.statusText}
                </span>
                {activeSelectedEntry.planet.force_nexus && (
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] text-[#6EC6FF]">
                    <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Force Nexus
                  </span>
                )}
                {selectedFlipped && (
                  <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
                    · Annexed
                  </span>
                )}
              </div>
              <div className="font-mono-tabular text-[11px] text-[#94A3B8]">
                {activeSelectedEntry.planet.region} · {activeSelectedEntry.controllerName} · Living{' '}
                {activeSelectedEntry.planet.cost_of_living.toLocaleString()} cr/yr · Crime{' '}
                {activeSelectedEntry.planet.crime_rate}%
              </div>
              {(() => {
                const travelPreview = getPlanetTravelPreview(
                  state,
                  activeSelectedEntry.planet.id,
                  catalog
                );
                const frictionTone =
                  travelPreview.frictionLevel === 'allied'
                    ? 'text-[#4EBA87]'
                    : travelPreview.frictionLevel === 'hostile'
                      ? 'text-[#F07171]'
                      : travelPreview.frictionLevel === 'tense'
                        ? 'text-[#E0A43E]'
                        : 'text-[#7DD3FC]';
                return (
                  <div
                    data-testid="quick-travel-selected-world-preview"
                    className="font-mono-tabular text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#94A3B8]"
                  >
                    <span className={`font-semibold ${frictionTone}`}>
                      {travelPreview.frictionLabel} · {travelPreview.curfewLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {travelPreview.tierLabel} (
                      {travelPreview.standing >= 0
                        ? `+${travelPreview.standing}`
                        : travelPreview.standing}
                      )
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#E0A43E]">{travelPreview.storyBadgeLabel}</span>
                  </div>
                );
              })()}
              {(() => {
                const borderImpact = evaluateBorderShiftImpact(
                  state,
                  catalog,
                  activeSelectedEntry.planet.id
                );
                const tariffText =
                  borderImpact.customsTariffDeltaPct === 0
                    ? 'Standard'
                    : borderImpact.customsTariffDeltaPct > 0
                      ? `+${borderImpact.customsTariffDeltaPct}% Corridor`
                      : `${borderImpact.customsTariffDeltaPct}% Tariff`;
                const tariffTone =
                  borderImpact.customsTariffDeltaPct >= 8
                    ? 'text-[#4EBA87]'
                    : borderImpact.customsTariffDeltaPct <= -12
                      ? 'text-[#F07171]'
                      : 'text-[#CBD5E1]';
                const riskTone =
                  borderImpact.inspectionRiskPct >= 55
                    ? 'text-[#F07171]'
                    : borderImpact.inspectionRiskPct >= 34
                      ? 'text-[#E0A43E]'
                      : 'text-[#7DD3FC]';
                return (
                  <div
                    data-testid="quick-travel-border-shift-strip"
                    className="mt-1.5 rounded-lg border border-white/[0.08] bg-[#0B121C] px-2.5 py-2 space-y-1 font-mono-tabular text-[11px]"
                  >
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[#9FB0C3]">
                      <span>
                        Authority:{' '}
                        <strong className="text-white">{borderImpact.controllerName}</strong>
                        {borderImpact.isFlipped && (
                          <span className="text-[#38BDF8]"> · Border Shift</span>
                        )}
                        {borderImpact.underSiege && (
                          <span className="text-[#F07171]"> · Siege</span>
                        )}
                        {borderImpact.canonLocked && (
                          <span className="text-[#94A3B8]"> · Canon Locked</span>
                        )}
                      </span>
                      <span aria-hidden="true" className="text-[#475569]">·</span>
                      <span>
                        Customs: <strong className={tariffTone}>{tariffText}</strong>
                      </span>
                      <span aria-hidden="true" className="text-[#475569]">·</span>
                      <span>
                        Inspection:{' '}
                        <strong className={riskTone}>{borderImpact.inspectionRiskPct}%</strong>
                      </span>
                    </div>
                    {borderImpact.localHeatWarning && (
                      <div className="text-[11px] text-[#F4D18C] font-sans leading-snug">
                        {borderImpact.localHeatWarning}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onToggleBookmarkPlanet && (
                <button
                  type="button"
                  data-testid="quick-travel-bookmark-btn"
                  aria-label={
                    bookmarkedSet.has(activeSelectedEntry.planet.id)
                      ? `Remove ${activeSelectedEntry.planet.name} bookmark`
                      : `Bookmark ${activeSelectedEntry.planet.name}`
                  }
                  aria-pressed={bookmarkedSet.has(activeSelectedEntry.planet.id)}
                  onClick={() => onToggleBookmarkPlanet(activeSelectedEntry.planet.id)}
                  className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border transition-colors ${
                    bookmarkedSet.has(activeSelectedEntry.planet.id)
                      ? 'border-[#E0A43E] bg-[#241D11] text-[#F5C96B]'
                      : 'border-white/[0.12] bg-[#0C131E] text-[#8FA0B5] hover:text-white'
                  }`}
                >
                  <Star
                    className={`w-4 h-4 ${
                      bookmarkedSet.has(activeSelectedEntry.planet.id) ? 'fill-[#E0A43E]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              )}

              {activeSelectedEntry.isHomeBase ? (
                <span className="min-h-[44px] px-3.5 rounded-lg bg-[#241D11] border border-[#E0A43E]/50 text-xs font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Current Home Base
                </span>
              ) : activeSelectedEntry.status === 'locked_ship' ? (
                <button
                  type="button"
                  onClick={onScrollToShipyard}
                  className="min-h-[44px] px-4 rounded-lg border border-[#A84252] bg-[#2A1419] text-xs font-semibold text-[#F6B3BD] hover:bg-[#3A1A21] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Needs Class ≤ {UNKNOWN_REGIONS_MAX_HYPERDRIVE} Ship
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="quick-travel-jump-btn"
                  disabled={!activeSelectedEntry.canJumpNow}
                  onClick={() => onTravelPlanet(activeSelectedEntry.planet.id)}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    activeSelectedEntry.canJumpNow
                      ? activeSelectedEntry.status === 'ship_direct'
                        ? 'bg-[#4EA8DE] text-[#081018] hover:bg-[#70BEF0]'
                        : 'bg-[#4EBA87] text-[#08130E] hover:bg-[#6AD0A0]'
                      : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeSelectedEntry.canJumpNow
                    ? `Quick-Jump (${activeSelectedEntry.fare} cr)`
                    : activeSelectedEntry.lockReason ?? `Need ${activeSelectedEntry.fare} cr`}
                </button>
              )}
            </div>
          </div>

          <p className="text-xs text-[#A8B8CA] leading-relaxed">
            {activeSelectedEntry.planet.description}
          </p>

          {selectedSiege && state.age >= ADULT_AGE && (
            <div className="rounded-lg border border-[#5A2930] bg-[#1F1216] px-3 py-2 font-mono-tabular text-xs text-[#FCA5A5]">
              Orbital Siege Active:{' '}
              {getFactionById(catalog, selectedSiege.attackerFactionId)?.shortName ??
                selectedSiege.attackerFactionId}{' '}
              ({selectedSiege.warfrontProgress}%) vs{' '}
              {getFactionById(catalog, selectedSiege.defenderFactionId)?.shortName ??
                selectedSiege.defenderFactionId}
              {selectedSiege.blockadeActive ? ' · Trade Blockade Surge (+55% war goods)' : ''}
            </div>
          )}

          {selectedMarketDemand && (
            <div
              data-testid="quick-travel-market-demand-card"
              className="rounded-xl border border-[#223347] bg-[#0B121C] p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white">
                  <TrendingUp
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: selectedMarketDemand.colorHex }}
                    aria-hidden="true"
                  />
                  <span>Local Market Demand</span>
                  <span className="text-[#475569]" aria-hidden="true">·</span>
                  <span
                    className="font-mono-tabular font-bold"
                    style={{ color: selectedMarketDemand.colorHex }}
                  >
                    {selectedMarketDemand.tierLabel} (
                    {formatMarketMultiplierPct(selectedMarketDemand.overallMultiplier)})
                  </span>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#CBD5E1]">
                  Business Ledgers{' '}
                  <strong style={{ color: selectedMarketDemand.colorHex }}>
                    ×{selectedMarketDemand.ledgerMultiplier.toFixed(2)}
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    'spaceport_cantina',
                    'nar_shaddaa_casino',
                    'corellian_drydock',
                    'spice_bacta_refinery',
                  ] as VenueTypeId[]
                ).map((venueTypeId) => {
                  const mult = selectedMarketDemand.venueMultipliers[venueTypeId];
                  const isBest = selectedMarketDemand.bestVenueTypeId === venueTypeId;
                  return (
                    <div
                      key={venueTypeId}
                      className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-1.5 ${
                        isBest
                          ? 'border-[#4EBA87]/45 bg-[#10201C]'
                          : 'border-[#1C2A3B] bg-[#0F1723]'
                      }`}
                    >
                      <span className="text-[11px] text-[#CBD5E1] truncate">
                        {VENUE_SHORT_LABELS[venueTypeId]}
                      </span>
                      <span
                        className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
                          mult >= 1.15
                            ? 'text-[#4EBA87]'
                            : mult >= 0.96
                              ? 'text-[#E0A43E]'
                              : 'text-[#F07171]'
                        }`}
                      >
                        ×{mult.toFixed(2)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {selectedMarketDemand.drivers.length > 0 && (
                <div className="font-mono-tabular text-[10px] text-[#8FA0B5] leading-snug">
                  Drivers: {selectedMarketDemand.drivers.join(' · ')}
                </div>
              )}
            </div>
          )}

          <div className="font-mono-tabular text-[11px] text-[#7D91A8] space-y-0.5">
            <div>
              Route: {activeSelectedEntry.travelModeLabel} · Services:{' '}
              {activeSelectedEntry.planet.available_services
                .map((s) => s.replace(/_/g, ' '))
                .join(', ')}
            </div>
            {!activeSelectedEntry.isHomeBase && activeSelectedEntry.status !== 'locked_ship' && (
              <div className={state.credits >= activeSelectedEntry.fare ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}>
                {state.credits >= activeSelectedEntry.fare
                  ? `Credits after jump: ${state.credits.toLocaleString()} cr → ${(state.credits - activeSelectedEntry.fare).toLocaleString()} cr`
                  : `Credit shortfall: need +${(activeSelectedEntry.fare - state.credits).toLocaleString()} cr more (Balance: ${state.credits.toLocaleString()} cr)`}
              </div>
            )}
          </div>
          {selectedPlanetLore.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowPlanetLore((v) => !v)}
                aria-expanded={showPlanetLore}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE] hover:text-[#7CC4EE]"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {showPlanetLore
                    ? `Hide ${activeSelectedEntry.planet.name} Lore Dossier`
                    : `Read ${activeSelectedEntry.planet.name} Planetary Lore (${selectedPlanetLore.length})`}
                </span>
              </button>
              {showPlanetLore && (
                <div className="mt-2 space-y-2 border-t border-[#1E2C3E] pt-2">
                  {selectedPlanetLore.map((lore) => (
                    <div key={lore.id} className="space-y-1 text-xs">
                      <div className="font-semibold text-[#E6EDF5]">{lore.title}</div>
                      <p className="text-[#9FB0C3] leading-relaxed">{lore.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Visual Quick-Travel Planet Tiles (Synced with Map Filter) */}
      <div className="px-4 sm:px-5 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span className="font-semibold text-white">
            Charted Destinations ({filteredEntries.length})
          </span>
          {(mapFilter !== 'all' || searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setMapFilter('all');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-[#4EA8DE] hover:underline"
            >
              Show All Worlds
            </button>
          )}
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[#7F92A8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="quick-travel-search-input"
            aria-label="Filter destination worlds"
            placeholder={`Filter ${summary.entries.length} destination worlds by name, region, faction, or grid...`}
            className="w-full min-h-[44px] rounded-xl border border-[#233246] bg-[#0B111A] pl-9 pr-11 text-xs text-white placeholder-[#64748B] focus:border-[#4EA8DE] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear destination filter"
              className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#94A3B8] hover:text-white"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {visibleCards.map((entry) => {
            const colors = getStatusColors(entry.status);
            const isSelected = activeSelectedEntry?.planet.id === entry.planet.id;
            const cardMarket = marketDemandByPlanet.get(entry.planet.id);

            return (
              <div
                key={entry.planet.id}
                data-testid={`quick-travel-card-${entry.planet.id}`}
                onClick={() => {
                  setSelectedPlanetId(entry.planet.id);
                  setShowPlanetLore(false);
                }}
                className={`rounded-xl border p-3 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                  colors.cardClass
                } ${isSelected ? 'ring-1 ring-white/45' : ''}`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: colors.dotFill }}
                      aria-hidden="true"
                    />
                    <span className="text-sm font-semibold text-white truncate">
                      {entry.planet.name}
                    </span>
                    {entry.isHomeBase && (
                      <span className="font-mono-tabular text-[10px] font-bold uppercase text-[#F5C96B]">
                        Home Base
                      </span>
                    )}
                    {entry.planet.force_nexus && (
                      <Sparkles
                        className="w-3 h-3 text-[#6EC6FF] shrink-0"
                        aria-label="Force Nexus"
                      />
                    )}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[#94A3B8] truncate">
                    {entry.planet.region} · {entry.controllerName}
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[#7B8BA0] truncate">
                    Living {entry.planet.cost_of_living.toLocaleString()} cr · Crime{' '}
                    {entry.planet.crime_rate}%
                  </div>
                  {(() => {
                    const rowPreview = getPlanetTravelPreview(state, entry.planet.id, catalog);
                    const rowTone =
                      rowPreview.frictionLevel === 'allied'
                        ? 'text-[#4EBA87]'
                        : rowPreview.frictionLevel === 'hostile'
                          ? 'text-[#F07171]'
                          : rowPreview.frictionLevel === 'tense'
                            ? 'text-[#E0A43E]'
                            : 'text-[#7DD3FC]';
                    return (
                      <div className="font-mono-tabular text-[10px] truncate text-[#8FA0B5]">
                        <span className={rowTone}>{rowPreview.frictionLabel}</span>
                        {' · '}
                        <span>{rowPreview.tierLabel}</span>
                        {' · '}
                        <span className="text-[#E0A43E]">{rowPreview.storyBadgeLabel}</span>
                      </div>
                    );
                  })()}
                  {cardMarket && (
                    <div
                      className="font-mono-tabular text-[10px] truncate"
                      style={{ color: cardMarket.colorHex }}
                    >
                      Market {cardMarket.tierLabel} ({formatMarketMultiplierPct(cardMarket.overallMultiplier)}) · Top:{' '}
                      {cardMarket.bestVenueLabel}
                    </div>
                  )}
                </div>

                {entry.isHomeBase ? (
                  <span className="min-h-[44px] px-3 rounded-lg bg-[#2A2111] text-[11px] font-semibold text-[#F5C96B] inline-flex items-center whitespace-nowrap shrink-0">
                    Stationed
                  </span>
                ) : entry.status === 'locked_ship' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onScrollToShipyard?.();
                    }}
                    className="min-h-[44px] px-2.5 rounded-lg border border-[#A84252]/60 bg-[#271318] text-[11px] font-semibold text-[#F29BA7] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Shipyard
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!entry.canJumpNow}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlanetId(entry.planet.id);
                      onTravelPlanet(entry.planet.id);
                    }}
                    className={`min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      entry.canJumpNow
                        ? entry.status === 'ship_direct'
                          ? 'bg-[#173047] border border-[#4EA8DE]/60 text-[#B8E4FF] hover:bg-[#1F415F]'
                          : 'bg-[#152E28] border border-[#4EBA87]/55 text-[#9FF0C7] hover:bg-[#1D3E36]'
                        : 'bg-[#17202C] text-[#64748B] cursor-not-allowed'
                    }`}
                  >
                    {entry.canJumpNow ? `Jump ${entry.fare}cr` : `${entry.fare}cr`}
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {mapFilter === 'all' && filteredEntries.length > 6 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowAllCards((v) => !v)}
              className="min-h-[44px] text-xs font-semibold text-[#4EA8DE] hover:underline"
            >
              {showAllCards
                ? 'Show Compact Sector List'
                : `Show All ${filteredEntries.length} Charted Planets`}
            </button>
          </div>
        )}
      </div>
    </WrapperTag>
  );
};
