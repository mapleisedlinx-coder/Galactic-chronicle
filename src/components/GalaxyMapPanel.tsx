import { StarAtlas } from './StarAtlas';
import { WorldWindow } from './WorldWindow';
import React, { lazy, Suspense, useMemo, useState } from 'react';
import { BookOpen, Box, Globe2, Home, Lock, Navigation } from 'lucide-react';
import type { CharacterState, GameCatalog, LoreCategory, QuickTravelPlanetEntry } from '../engine/types';
import {
  ADULT_AGE,
  ensureGalacticTimelineState,
  formatPlanetServiceLabel,
  getFactionById,
  getLoreForPlanet,
  getVoyageMapSummary,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
} from '../engine/engine';
import type { GalaxyMapFilter } from '../engine/galaxyMapViewport';
import { computeGalacticCartographySnapshot } from '../engine/galaxyTerritories';
import { InteractiveGalaxyHolomap } from './InteractiveGalaxyHolomap';

const GalaxyHolomap3DModal = lazy(() => import('./holomap3d/GalaxyHolomap3DModal'));

interface GalaxyMapPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onTravelPlanet?: (planetId: string) => void;
  onLaunchHyperlaneConvoy?: (hyperlaneId: string) => void;
  onLaunchFrontLineOp?: (
    action: 'blockade_run' | 'proxy_coup' | 'combat_clash',
    planetId: string
  ) => void;
  onLaunchPlanetaryConquest?: (planetId: string) => void;
}

const LORE_CATEGORY_LABELS: Record<LoreCategory, string> = {
  eras: 'Era History',
  battles_legends: 'Battles & Legends',
  factions: 'Faction Doctrine',
  worlds: 'Planetary Atlas',
  force_traditions: 'Force Lore',
  species_tech: 'Species & Tech',
  galactic_society: 'Galactic Society',
  underworld: 'Underworld',
};

export const GalaxyMapPanel: React.FC<GalaxyMapPanelProps> = ({
  state,
  catalog,
  onTravelPlanet,
  onLaunchHyperlaneConvoy,
  onLaunchFrontLineOp,
  onLaunchPlanetaryConquest,
}) => {
  const summary = useMemo(
    () => getVoyageMapSummary(state, catalog),
    [state, catalog]
  );
  const galacticState = ensureGalacticTimelineState(state, catalog);
  const flippedMap = galacticState.planetControlOverrides;

  const [orbital, setOrbital] = useState(true);
  const [mapFilter, setMapFilter] = useState<GalaxyMapFilter>('all');
  const [selectedPlanetId, setSelectedPlanetId] = useState<string>(
    state.currentPlanetId || 'coruscant'
  );
  const [showLore, setShowLore] = useState<boolean>(false);
  const [showFull3DModal, setShowFull3DModal] = useState<boolean>(false);

  const entryById = useMemo(() => {
    const map = new Map<string, QuickTravelPlanetEntry>();
    for (const entry of summary.entries) {
      map.set(entry.planet.id, entry);
    }
    return map;
  }, [summary.entries]);

  const activeEntry = useMemo(() => {
    return (
      entryById.get(selectedPlanetId) ??
      summary.entries.find((e) => e.isHomeBase) ??
      summary.entries[0] ??
      null
    );
  }, [entryById, selectedPlanetId, summary.entries]);

  const activeSieges = useMemo(()=>state.activeSieges??[],[state.activeSieges]);
  const siegeByPlanetId = useMemo(() => {
    const map = new Map<string, (typeof activeSieges)[number]>();
    for (const s of activeSieges) {
      map.set(s.planetId, s);
    }
    return map;
  }, [activeSieges]);
  const siegePlanetIds = useMemo(() => new Set(siegeByPlanetId.keys()), [siegeByPlanetId]);
  const activeShip = summary.bestHyperdriveShip ?? summary.ownedStarships[0] ?? null;

  const flippedCount = Object.keys(flippedMap).length;
  const cartography = useMemo(
    () => computeGalacticCartographySnapshot(state, catalog, summary.entries),
    [state, catalog, summary.entries]
  );

  if (summary.entries.length === 0) return null;

  const selectedFaction = activeEntry
    ? getFactionById(catalog, activeEntry.controllerId)
    : undefined;
  const selectedLore = activeEntry
    ? getLoreForPlanet(activeEntry.planet.id, catalog)
    : [];
  const isSelectedFlipped = activeEntry
    ? Boolean(flippedMap[activeEntry.planet.id])
    : false;
  const selectedSiege = activeEntry
    ? siegeByPlanetId.get(activeEntry.planet.id)
    : undefined;
  const selectedEnclave = activeEntry
    ? cartography.enclaveNameByPlanetId.get(activeEntry.planet.id)
    : undefined;
  const isSelectedFrontLine = activeEntry
    ? cartography.frontLinePlanetIds.has(activeEntry.planet.id)
    : false;

  return (
    <div
      data-testid="galaxy-map-panel"
      data-no-swipe="true"
      className="rounded-xl border border-[#1E2937] bg-[#0B111A] overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#1A2534] flex flex-wrap items-center justify-between gap-2 bg-[#0E1521]">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
          <Globe2 className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
          <span>Galactic atlas</span>
        </div>
        <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
          {summary.entries.length} Worlds · {cartography.contestedBordersCount} Front Lines ·{' '}
          {flippedCount} Annexed
        </span>
      </div>

      {/* Shared Zoomable & Pannable Interactive Holomap */}
      <div className="bg-[#060A11] p-3 border-b border-[#1A2534]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="sl-controls" role="group" aria-label="Map style">
            <button data-testid="map-3d" aria-pressed={orbital} onClick={() => setOrbital(true)}>Star atlas</button>
            <button data-testid="map-2d" aria-pressed={!orbital} onClick={() => setOrbital(false)}>Territory &amp; trade</button>
          </div>
          <button
            type="button"
            data-testid="open-3d-holomap-btn"
            onClick={() => setShowFull3DModal(true)}
            className="min-h-[44px] px-3 rounded-lg border border-[#E0A43E]/60 bg-[#211A0E] text-[#FDE68A] hover:bg-[#2F2413] text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Detailed 3D Holomap</span>
          </button>
        </div>
        {orbital ? <StarAtlas entries={summary.entries} selected={activeEntry?.planet.id ?? ''}
          era={state.eraId} sieges={siegeByPlanetId} select={id => { setSelectedPlanetId(id); setShowLore(false); }} /> :
        <InteractiveGalaxyHolomap
          state={state}
          catalog={catalog}
          entries={summary.entries}
          selectedPlanetId={activeEntry?.planet.id ?? null}
          onSelectPlanet={(planetId) => {
            setSelectedPlanetId(planetId);
            setShowLore(false);
          }}
          onTravelPlanet={onTravelPlanet}
          defaultColorMode="faction"
          filter={mapFilter}
          onFilterChange={setMapFilter}
          svgTestId="galaxy-territory-svg"
          nodeTestIdPrefix="galaxy-map-node-"
          filterTestIdPrefix="galaxy-map-filter-"
          showRegionFilterBar={true}
          showFactionLegend={true}
          onLaunchHyperlaneConvoy={onLaunchHyperlaneConvoy}
          onLaunchFrontLineOp={onLaunchFrontLineOp}
        />}
      </div>

      {/* Selected World Intelligence Dossier */}
      {activeEntry && (
        <div
          data-testid="galaxy-map-inspector"
          className="p-4 space-y-2.5 bg-[#0F1724]"
        >
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h4 className="font-display text-xl font-bold tracking-wide text-white">
                  {activeEntry.planet.name}
                </h4>
                {activeEntry.planet.gridCoord && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#E0A43E]">
                    [{activeEntry.planet.gridCoord}]
                  </span>
                )}
                <span
                  className="font-mono-tabular text-xs font-semibold"
                  style={{ color: selectedFaction?.accentColor ?? '#E0A43E' }}
                >
                  {activeEntry.controllerName}
                </span>
                {selectedEnclave && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#99F6E4]">
                    · {selectedEnclave}
                  </span>
                )}
                {isSelectedFrontLine && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#FCA5A5]">
                    · Active Front Line
                  </span>
                )}
                {isSelectedFlipped && (
                  <span className="font-mono-tabular text-xs font-semibold text-[#38BDF8]">
                    · Annexed / Flipped
                  </span>
                )}
              </div>
              <div className="font-mono-tabular text-xs text-[#94A3B8]">
                {activeEntry.planet.region} · Living{' '}
                {activeEntry.planet.cost_of_living.toLocaleString()} cr/yr · Crime{' '}
                {activeEntry.planet.crime_rate}%
                {activeEntry.planet.force_nexus ? ' · Force Nexus' : ''}
              </div>
            </div>

            {onTravelPlanet && (
              activeEntry.isHomeBase ? (
                <span className="min-h-[44px] px-3.5 rounded-lg border border-[#E0A43E]/50 bg-[#231B0E] text-xs font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Current location
                </span>
              ) : activeEntry.status === 'locked_ship' ? (
                <span className="min-h-[44px] px-3.5 rounded-lg border border-[#5A2930] bg-[#221216] text-xs font-semibold text-[#F29BA7] inline-flex items-center gap-1.5 whitespace-normal break-words max-w-full">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeEntry.lockReason ?? `Needs Class ≤ ${UNKNOWN_REGIONS_MAX_HYPERDRIVE} Ship`}
                </span>
              ) : (
                <button
                  type="button"
                  data-testid="galaxy-map-travel-btn"
                  disabled={!activeEntry.canJumpNow}
                  onClick={() => onTravelPlanet(activeEntry.planet.id)}
                  className={`min-h-[44px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-normal break-words max-w-full transition-colors ${
                    activeEntry.canJumpNow
                      ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeEntry.canJumpNow
                    ? `Travel Here (${activeEntry.fare} cr · ${activeEntry.actionCost ?? 0} AP)`
                    : activeEntry.lockReason ?? `Need ${activeEntry.fare} cr`}
                </button>
              )
            )}
          </div>

          <WorldWindow key={activeEntry.planet.id} planet={activeEntry.planet} catalog={catalog} />

          {selectedLore[0] && (
            <p
              data-testid="galaxy-map-lore-teaser"
              className="text-xs text-[#94A3B8] leading-relaxed"
            >
              <span className="font-mono-tabular text-[11px] font-semibold text-[#4EA8DE] mr-1.5">
                Archive:
              </span>
              {selectedLore[0].summary}
            </p>
          )}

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

          <div className="font-mono-tabular text-[11px] text-[#7D91A8]">
            Facilities:{' '}
            {activeEntry.planet.available_services
              .map((svc) => formatPlanetServiceLabel(svc))
              .join(' · ')}
          </div>

          {onLaunchPlanetaryConquest &&
            state.age >= ADULT_AGE &&
            activeEntry.controllerId !== state.factionId && (
            <div className="pt-1">
              <button
                type="button"
                data-testid="galaxy-map-conquest-btn"
                onClick={() => onLaunchPlanetaryConquest(activeEntry.planet.id)}
                className="min-h-[44px] w-full sm:w-auto px-4 rounded-xl border border-[#E0A43E]/70 bg-[#231B0E] text-[#FDE68A] hover:bg-[#322613] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Globe2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Launch Planetary Conquest (Space RTS → XCOM 2)</span>
              </button>
            </div>
          )}

          {selectedLore.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                data-testid="galaxy-map-lore-toggle"
                onClick={() => setShowLore((v) => !v)}
                aria-expanded={showLore}
                className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE] hover:text-[#7CC4EE]"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {showLore
                    ? `Hide ${activeEntry.planet.name} Archive`
                    : `Read ${activeEntry.planet.name} Archive (${selectedLore.length})`}
                </span>
              </button>
              {showLore && (
                <div
                  data-testid="galaxy-map-lore-entries"
                  className="mt-2.5 space-y-3 border-t border-[#1A2534] pt-2.5"
                >
                  {selectedLore.map((lore) => (
                    <div key={lore.id} className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-white">{lore.title}</span>
                        <span className="font-mono-tabular text-[11px] text-[#7B8BA0]">
                          {LORE_CATEGORY_LABELS[lore.category]}
                        </span>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-[#4EA8DE]">
                        {lore.subtitle}
                      </div>
                      <p className="text-[#CBD5E1] leading-relaxed">{lore.body}</p>
                      {lore.keyFigures.length > 0 && (
                        <div className="font-mono-tabular text-[11px] text-[#8FA0B5]">
                          Key Figures:{' '}
                          <span className="text-[#E0A43E]">{lore.keyFigures.join(' · ')}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {showFull3DModal && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[80] bg-[#050911] flex items-center justify-center text-xs font-mono-tabular text-[#9EB0C5]">
              Initializing Galactic Holotable...
            </div>
          }
        >
          <GalaxyHolomap3DModal
            state={state}
            catalog={catalog}
            entries={summary.entries}
            activeShip={activeShip}
            siegePlanetIds={siegePlanetIds}
            initialSelectedPlanetId={activeEntry?.planet.id ?? state.currentPlanetId ?? 'coruscant'}
            onClose={() => setShowFull3DModal(false)}
            onReturnTo2D={()=>{setOrbital(false);setShowFull3DModal(false);}}
            onSelectPlanet={id=>{setSelectedPlanetId(id);setShowLore(false);}}
            filter={mapFilter}
            onFilterChange={setMapFilter}
            onLaunchHyperlaneConvoy={onLaunchHyperlaneConvoy}
            onLaunchFrontLineOp={onLaunchFrontLineOp}
            onLaunchPlanetaryConquest={onLaunchPlanetaryConquest}
            onTravelPlanet={onTravelPlanet}
          />
        </Suspense>
      )}
    </div>
  );
};
