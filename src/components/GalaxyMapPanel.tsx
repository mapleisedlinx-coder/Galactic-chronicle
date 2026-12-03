import React, { useMemo, useState } from 'react';
import { BookOpen, Globe2, Home, Lock, Navigation, Sparkles } from 'lucide-react';
import type { CharacterState, GameCatalog, LoreCategory, QuickTravelPlanetEntry } from '../engine/types';
import {
  ensureGalacticTimelineState,
  formatPlanetServiceLabel,
  getFactionById,
  getLoreForPlanet,
  getQuickTravelSummary,
  UNKNOWN_REGIONS_MAX_HYPERDRIVE,
} from '../engine/engine';
import { playDatapadTone } from '../engine/sound';

interface GalaxyMapPanelProps {
  state: CharacterState;
  catalog: GameCatalog;
  onTravelPlanet?: (planetId: string) => void;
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

type GalaxyMapFilter =
  | 'all'
  | 'core'
  | 'mid'
  | 'outer'
  | 'unknown'
  | 'force_nexus'
  | 'besieged'
  | 'flipped';

const MAP_WIDTH = 1000;
const MAP_HEIGHT = 560;
const CORE_CENTER_X = 520;
const CORE_CENTER_Y = 272;

// Major Galactic Hyperlane Corridors connecting iconic charted worlds
const HYPERLANE_LINKS: Array<[string, string]> = [
  ['coruscant', 'alderaan'],
  ['alderaan', 'kuat'],
  ['kuat', 'corellia'],
  ['coruscant', 'tython'],
  ['coruscant', 'ord_mantell'],
  ['ord_mantell', 'mandalore'],
  ['mandalore', 'taris'],
  ['taris', 'dantooine'],
  ['taris', 'korriban'],
  ['korriban', 'malachor'],
  ['alderaan', 'onderon'],
  ['onderon', 'kashyyyk'],
  ['kashyyyk', 'lothal'],
  ['lothal', 'mon_cala'],
  ['kashyyyk', 'kessel'],
  ['corellia', 'naboo'],
  ['naboo', 'christophsis'],
  ['christophsis', 'tatooine'],
  ['tatooine', 'geonosis'],
  ['christophsis', 'ryloth'],
  ['tatooine', 'nar_shaddaa'],
  ['nar_shaddaa', 'kessel'],
  ['tatooine', 'scarif'],
  ['scarif', 'kamino'],
  ['corellia', 'jakku'],
  ['jakku', 'bespin'],
  ['bespin', 'hoth'],
  ['bespin', 'endor'],
  ['naboo', 'dagobah'],
  ['dagobah', 'mustafar'],
  ['tython', 'ilum'],
  ['ilum', 'csilla'],
  ['ilum', 'odessen'],
  ['odessen', 'csilla'],
  ['csilla', 'exegol'],
  ['exegol', 'endor'],
  ['ord_mantell', 'mygeeto'],
  ['mygeeto', 'dantooine'],
  ['jakku', 'takodana'],
  ['takodana', 'tython'],
  ['bespin', 'jedha'],
  ['jedha', 'thyferra'],
  ['thyferra', 'corellia'],
  ['thyferra', 'sullust'],
  ['sullust', 'dagobah'],
  ['naboo', 'manaan'],
  ['manaan', 'umbara'],
  ['umbara', 'kashyyyk'],
  ['mandalore', 'yavin_4'],
  ['yavin_4', 'felucia'],
  ['felucia', 'mon_cala'],
  ['tatooine', 'nevarro'],
  ['nevarro', 'scarif'],
];

function matchesMapFilter(
  entry: QuickTravelPlanetEntry,
  filter: GalaxyMapFilter,
  flippedIds: Record<string, string>,
  besiegedIds: Set<string>
): boolean {
  const reg = entry.planet.region.toLowerCase();
  switch (filter) {
    case 'all':
      return true;
    case 'core':
      return reg.includes('core') || reg.includes('inner');
    case 'mid':
      return reg.includes('mid') || reg.includes('expansion');
    case 'outer':
      return reg.includes('outer') || reg.includes('wild') || reg.includes('hutt');
    case 'unknown':
      return reg.includes('unknown');
    case 'force_nexus':
      return entry.planet.force_nexus;
    case 'besieged':
      return besiegedIds.has(entry.planet.id);
    case 'flipped':
      return Boolean(flippedIds[entry.planet.id]);
  }
}

export const GalaxyMapPanel: React.FC<GalaxyMapPanelProps> = ({
  state,
  catalog,
  onTravelPlanet,
}) => {
  const summary = useMemo(
    () => getQuickTravelSummary(state, catalog),
    [state, catalog]
  );
  const galacticState = ensureGalacticTimelineState(state, catalog);
  const flippedMap = galacticState.planetControlOverrides;

  const [mapFilter, setMapFilter] = useState<GalaxyMapFilter>('all');
  const [selectedPlanetId, setSelectedPlanetId] = useState<string>(state.currentPlanetId || 'coruscant');
  const [showLore, setShowLore] = useState<boolean>(false);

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

  const activeSieges = state.activeSieges ?? [];
  const siegeByPlanetId = useMemo(() => {
    const map = new Map<string, (typeof activeSieges)[number]>();
    for (const s of activeSieges) {
      map.set(s.planetId, s);
    }
    return map;
  }, [activeSieges]);
  const besiegedIdSet = useMemo(() => new Set(activeSieges.map((s) => s.planetId)), [activeSieges]);

  const flippedCount = Object.keys(flippedMap).length;
  const nexusCount = summary.entries.filter((e) => e.planet.force_nexus).length;

  // Legend counts by controlling faction in the current era/divergence state
  const factionTerritories = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; color: string; count: number }>();
    for (const entry of summary.entries) {
      const fid = entry.controllerId;
      const fac = getFactionById(catalog, fid);
      const existing = counts.get(fid);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(fid, {
          id: fid,
          name: fac?.shortName ?? entry.controllerName,
          color: fac?.accentColor ?? '#7B8BA0',
          count: 1,
        });
      }
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [summary.entries, catalog]);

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
  const selectedSiege = activeEntry ? siegeByPlanetId.get(activeEntry.planet.id) : undefined;

  const filterButtons: Array<{ id: GalaxyMapFilter; label: string }> = [
    { id: 'all', label: `All (${summary.entries.length})` },
    { id: 'core', label: 'Core & Inner' },
    { id: 'mid', label: 'Mid Rim' },
    { id: 'outer', label: 'Outer & Wild' },
    { id: 'unknown', label: 'Unknown Regions' },
    { id: 'force_nexus', label: `Force Nexus (${nexusCount})` },
    ...(activeSieges.length > 0
      ? [{ id: 'besieged' as const, label: `Under Siege (${activeSieges.length})` }]
      : []),
    ...(flippedCount > 0
      ? [{ id: 'flipped' as const, label: `Flipped (${flippedCount})` }]
      : []),
  ];

  return (
    <div
      data-testid="galaxy-map-panel"
      className="rounded-xl border border-[#1E2937] bg-[#0B111A] overflow-hidden"
    >
      {/* Header & Filter Strip */}
      <div className="px-4 py-3 border-b border-[#1A2534] flex flex-col gap-2.5 bg-[#0E1521]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
            <Globe2 className="w-4 h-4 text-[#E0A43E] shrink-0" aria-hidden="true" />
            <span>Interactive Galactic Territory Map</span>
          </div>
          <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
            {summary.entries.length} Charted Worlds · {flippedCount} Annexed / Flipped
          </span>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter territory map worlds"
        >
          {filterButtons.map((btn) => {
            const active = mapFilter === btn.id;
            return (
              <button
                key={btn.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`galaxy-map-filter-${btn.id}`}
                onClick={() => {
                  playDatapadTone('nav');
                  setMapFilter(btn.id);
                }}
                className={`min-h-[34px] rounded-md px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#E0A43E] text-[#0B0F14] font-semibold'
                    : 'bg-[#121A26] border border-[#233246] text-[#9FB0C3] hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1000x560 Interactive SVG Star Map */}
      <div className="bg-[#060A11] p-2 sm:p-3 border-b border-[#1A2534]">
        <svg
          data-testid="galaxy-territory-svg"
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="w-full h-auto block select-none rounded-lg border border-[#172436]"
          role="img"
          aria-label="Interactive Galactic Territory Star Map"
        >
          <defs>
            <radialGradient id="gmap-core-bg" cx="52%" cy="49%" r="54%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.14" />
              <stop offset="45%" stopColor="#1E3A5F" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#060A11" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="gmap-home-halo" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#E0A43E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#E0A43E" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="#060A11" />
          <ellipse cx={CORE_CENTER_X} cy={CORE_CENTER_Y} rx="460" ry="255" fill="url(#gmap-core-bg)" />

          {/* Galactic Sector Grid & Region Rings */}
          <line x1={CORE_CENTER_X} y1="16" x2={CORE_CENTER_X} y2={MAP_HEIGHT - 16} stroke="#111E2E" strokeWidth="1" strokeDasharray="4 6" />
          <line x1="20" y1={CORE_CENTER_Y} x2={MAP_WIDTH - 20} y2={CORE_CENTER_Y} stroke="#111E2E" strokeWidth="1" strokeDasharray="4 6" />
          <ellipse cx={CORE_CENTER_X} cy={CORE_CENTER_Y} rx="92" ry="68" fill="none" stroke="#182B42" strokeWidth="1" strokeDasharray="3 4" />
          <ellipse cx={CORE_CENTER_X} cy={CORE_CENTER_Y} rx="210" ry="152" fill="none" stroke="#16273C" strokeWidth="1" strokeDasharray="3 5" />
          <ellipse cx={CORE_CENTER_X} cy={CORE_CENTER_Y} rx="372" ry="240" fill="none" stroke="#142336" strokeWidth="1" strokeDasharray="4 6" />
          <path d="M 275 24 Q 230 278 282 536" fill="none" stroke="#3B232B" strokeWidth="1.2" strokeDasharray="6 6" />

          {/* Subtle Cartographic Sector Captions */}
          <text x="64" y="34" fill="#8C515D" fontSize="11" fontFamily="monospace" letterSpacing="1.6">
            UNKNOWN REGIONS
          </text>
          <text x={CORE_CENTER_X} y="216" textAnchor="middle" fill="#3B5B7D" fontSize="10" fontFamily="monospace" letterSpacing="1.4">
            CORE WORLDS
          </text>
          <text x={CORE_CENTER_X} y="132" textAnchor="middle" fill="#324F6D" fontSize="10" fontFamily="monospace" letterSpacing="1.4">
            MID RIM
          </text>
          <text x="860" y="34" textAnchor="middle" fill="#2F4964" fontSize="10" fontFamily="monospace" letterSpacing="1.4">
            OUTER RIM
          </text>

          {/* Major Hyperlane Vectors */}
          {HYPERLANE_LINKS.map(([aId, bId]) => {
            const a = entryById.get(aId);
            const b = entryById.get(bId);
            if (!a || !b || a.planet.mapX == null || a.planet.mapY == null || b.planet.mapX == null || b.planet.mapY == null) {
              return null;
            }
            const connectedToSelected =
              activeEntry && (activeEntry.planet.id === aId || activeEntry.planet.id === bId);
            return (
              <line
                key={`${aId}-${bId}`}
                x1={a.planet.mapX}
                y1={a.planet.mapY}
                x2={b.planet.mapX}
                y2={b.planet.mapY}
                stroke={connectedToSelected ? '#4EA8DE' : '#1E344D'}
                strokeWidth={connectedToSelected ? '1.8' : '1'}
                strokeOpacity={connectedToSelected ? '0.85' : '0.45'}
              />
            );
          })}

          {/* Planet Markers */}
          {summary.entries.map((entry) => {
            const px = entry.planet.mapX ?? 500;
            const py = entry.planet.mapY ?? 280;
            const fac = getFactionById(catalog, entry.controllerId);
            const color = fac?.accentColor ?? '#94A3B8';
            const isSelected = activeEntry?.planet.id === entry.planet.id;
            const isFlipped = Boolean(flippedMap[entry.planet.id]);
            const isBesieged = besiegedIdSet.has(entry.planet.id);
            const matches = matchesMapFilter(entry, mapFilter, flippedMap, besiegedIdSet);
            const opacity = matches || isSelected || entry.isHomeBase ? 1 : 0.22;

            // Nudge label nicely away from crowded core neighbor pairs
            let labelDy = py > CORE_CENTER_Y ? 18 : -11;
            let textAnchor: 'start' | 'middle' | 'end' = 'middle';
            let labelDx = 0;
            if (entry.planet.id === 'coruscant') {
              labelDy = -13;
              labelDx = -8;
              textAnchor = 'end';
            } else if (entry.planet.id === 'alderaan') {
              labelDy = -11;
              labelDx = 8;
              textAnchor = 'start';
            } else if (entry.planet.id === 'kuat') {
              labelDy = 13;
              labelDx = 10;
              textAnchor = 'start';
            } else if (entry.planet.id === 'tython') {
              labelDy = 15;
              labelDx = -10;
              textAnchor = 'end';
            } else if (entry.planet.id === 'corellia') {
              labelDy = 19;
            }

            return (
              <g
                key={entry.planet.id}
                data-testid={`galaxy-map-node-${entry.planet.id}`}
                role="button"
                tabIndex={0}
                aria-label={`${entry.planet.name} controlled by ${entry.controllerName}`}
                onClick={() => {
                  playDatapadTone('nav');
                  setSelectedPlanetId(entry.planet.id);
                  setShowLore(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    playDatapadTone('nav');
                    setSelectedPlanetId(entry.planet.id);
                    setShowLore(false);
                  }
                }}
                style={{ cursor: 'pointer', opacity }}
                className="focus:outline-none"
              >
                <circle cx={px} cy={py} r="18" fill="transparent" />

                {entry.isHomeBase && (
                  <>
                    <circle cx={px} cy={py} r="22" fill="url(#gmap-home-halo)" />
                    <circle
                      cx={px}
                      cy={py}
                      r="12"
                      fill="none"
                      stroke="#E0A43E"
                      strokeWidth="1.6"
                      strokeDasharray="3 2.5"
                    />
                  </>
                )}

                {isBesieged && (
                  <>
                    <circle
                      cx={px}
                      cy={py}
                      r="16.5"
                      fill="none"
                      stroke="#F87171"
                      strokeWidth="1.6"
                      strokeDasharray="4 3"
                    />
                    <line x1={px - 20} y1={py} x2={px - 12} y2={py} stroke="#F87171" strokeWidth="1.4" />
                    <line x1={px + 12} y1={py} x2={px + 20} y2={py} stroke="#F87171" strokeWidth="1.4" />
                    <line x1={px} y1={py - 20} x2={px} y2={py - 12} stroke="#F87171" strokeWidth="1.4" />
                    <line x1={px} y1={py + 12} x2={px} y2={py + 20} stroke="#F87171" strokeWidth="1.4" />
                  </>
                )}

                {isFlipped && (
                  <circle
                    cx={px}
                    cy={py}
                    r="11"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="1.6"
                  />
                )}

                {entry.planet.force_nexus && (
                  <polygon
                    points={`${px},${py - 10} ${px + 10},${py} ${px},${py + 10} ${px - 10},${py}`}
                    fill="none"
                    stroke="#7DD3FC"
                    strokeWidth="1.1"
                    strokeOpacity="0.8"
                  />
                )}

                {isSelected && (
                  <circle
                    cx={px}
                    cy={py}
                    r="14.5"
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="1.6"
                  />
                )}

                <circle
                  cx={px}
                  cy={py}
                  r={entry.isHomeBase ? 7 : isSelected ? 6.5 : 5.2}
                  fill={color}
                  stroke={isSelected || entry.isHomeBase ? '#FFFFFF' : '#0B111A'}
                  strokeWidth={isSelected || entry.isHomeBase ? '1.8' : '1.4'}
                />

                <text
                  x={px + labelDx}
                  y={py + labelDy}
                  textAnchor={textAnchor}
                  fill={
                    entry.isHomeBase
                      ? '#F8D481'
                      : isSelected
                        ? '#FFFFFF'
                        : '#C7D3E3'
                  }
                  fontSize={isSelected || entry.isHomeBase ? '12' : '10.5'}
                  fontWeight={isSelected || entry.isHomeBase ? '700' : '500'}
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {entry.planet.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Territory Ownership Color Key (No Pill Sandwiches, Simple Inline Legend) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2.5 px-1 text-[11px] font-mono-tabular text-[#A5B4C6]">
          {factionTerritories.map((item) => (
            <span key={item.id} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: item.color }}
                aria-hidden="true"
              />
              <span>
                {item.name} ({item.count})
              </span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#7DD3FC]">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            Force Nexus
          </span>
          {activeSieges.length > 0 && (
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#F87171]">
              <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[#F87171] shrink-0" aria-hidden="true" />
              Active Siege ({activeSieges.length})
            </span>
          )}
        </div>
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
                <span
                  className="font-mono-tabular text-xs font-semibold"
                  style={{ color: selectedFaction?.accentColor ?? '#E0A43E' }}
                >
                  {activeEntry.controllerName}
                </span>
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
                <span className="min-h-[42px] px-3.5 rounded-lg border border-[#E0A43E]/50 bg-[#231B0E] text-xs font-semibold text-[#F5C96B] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Current Home Base
                </span>
              ) : activeEntry.status === 'locked_ship' ? (
                <span className="min-h-[42px] px-3.5 rounded-lg border border-[#5A2930] bg-[#221216] text-xs font-semibold text-[#F29BA7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Needs Class ≤ {UNKNOWN_REGIONS_MAX_HYPERDRIVE} Ship
                </span>
              ) : (
                <button
                  type="button"
                  data-testid="galaxy-map-travel-btn"
                  disabled={!activeEntry.canJumpNow}
                  onClick={() => onTravelPlanet(activeEntry.planet.id)}
                  className={`min-h-[42px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    activeEntry.canJumpNow
                      ? 'bg-[#E0A43E] text-[#0B0F14] hover:bg-[#EBBA61]'
                      : 'bg-[#192330] text-[#64748B] cursor-not-allowed'
                  }`}
                >
                  <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {activeEntry.canJumpNow
                    ? `Travel Here (${activeEntry.fare} cr)`
                    : activeEntry.lockReason ?? `Need ${activeEntry.fare} cr`}
                </button>
              )
            )}
          </div>

          <p className="text-xs text-[#B2C0D0] leading-relaxed">
            {activeEntry.planet.description}
          </p>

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

          {selectedSiege && (
            <div className="rounded-lg border border-[#5A2930] bg-[#1F1216] px-3 py-2 font-mono-tabular text-xs text-[#FCA5A5]">
              Orbital Siege Active:{' '}
              {getFactionById(catalog, selectedSiege.attackerFactionId)?.shortName ?? selectedSiege.attackerFactionId}{' '}
              ({selectedSiege.warfrontProgress}%) vs{' '}
              {getFactionById(catalog, selectedSiege.defenderFactionId)?.shortName ?? selectedSiege.defenderFactionId}
              {selectedSiege.blockadeActive ? ' · Trade Blockade Surge (+55% war goods)' : ''}
            </div>
          )}

          <div className="font-mono-tabular text-[11px] text-[#7D91A8]">
            Facilities:{' '}
            {activeEntry.planet.available_services
              .map((svc) => formatPlanetServiceLabel(svc))
              .join(' · ')}
          </div>

          {selectedLore.length > 0 && (
            <div className="pt-1">
              <button
                type="button"
                data-testid="galaxy-map-lore-toggle"
                onClick={() => setShowLore((v) => !v)}
                aria-expanded={showLore}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4EA8DE] hover:text-[#7CC4EE]"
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
    </div>
  );
};
